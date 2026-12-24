import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  X,
  Check,
  Maximize2,
  Minimize2,
  CornerDownLeft,
} from 'lucide-react';
import {
  ExecutionSnapshot,
  MachineDefinition,
  MoveDirection,
  TransitionRule,
} from '../types/turing';
import {
  displaySymbol,
  getCellSymbol,
  makeTransitionKey,
} from '../lib/engine';

interface TransitionTableProps {
  machine: MachineDefinition;
  snapshot: ExecutionSnapshot;
  selectedCell: { state: string; symbol: string } | null;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onSelectCell: (cell: { state: string; symbol: string } | null) => void;
  onUpsertRule: (state: string, readSymbol: string, rule: TransitionRule) => void;
  onDeleteRule: (state: string, readSymbol: string) => void;
  onAddState: (name: string) => string | null;
  onRemoveState: (state: string) => void;
  onAddSymbol: (symbol: string) => string | null;
  onRemoveSymbol: (symbol: string) => void;
  onSetStartState: (state: string) => void;
  onToggleAcceptState: (state: string) => void;
  onToggleRejectState: (state: string) => void;
}

export function TransitionTable({
  machine,
  snapshot,
  selectedCell,
  isExpanded,
  onToggleExpand,
  onSelectCell,
  onUpsertRule,
  onDeleteRule,
  onAddState,
  onRemoveState,
  onAddSymbol,
  onRemoveSymbol,
  onSetStartState,
  onToggleAcceptState,
  onToggleRejectState,
}: TransitionTableProps) {
  const [addingState, setAddingState] = useState(false);
  const [newStateName, setNewStateName] = useState('');
  const [addingSymbol, setAddingSymbol] = useState(false);
  const [newSymbolChar, setNewSymbolChar] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);

  // Rule editor form state
  const [draftWrite, setDraftWrite] = useState('');
  const [draftMove, setDraftMove] = useState<MoveDirection>('R');
  const [draftNext, setDraftNext] = useState('');

  const symbols = useMemo(
    () => Array.from(new Set([...machine.alphabet, machine.blankSymbol])),
    [machine.alphabet, machine.blankSymbol],
  );

  const currentRead = getCellSymbol(snapshot.tape, snapshot.head, machine.blankSymbol);

  useEffect(() => {
    if (!selectedCell) return;
    const existing = machine.transitions[makeTransitionKey(selectedCell.state, selectedCell.symbol)];
    if (existing) {
      setDraftWrite(existing.write);
      setDraftMove(existing.move);
      setDraftNext(existing.nextState);
    } else {
      setDraftWrite(selectedCell.symbol);
      setDraftMove('R');
      setDraftNext(selectedCell.state);
    }
  }, [selectedCell, machine.transitions]);

  const handleConfirmAddState = () => {
    const err = onAddState(newStateName.trim());
    if (err) {
      setInlineError(err);
      return;
    }
    setInlineError(null);
    setNewStateName('');
    setAddingState(false);
  };

  const handleConfirmAddSymbol = () => {
    const err = onAddSymbol(newSymbolChar.trim());
    if (err) {
      setInlineError(err);
      return;
    }
    setInlineError(null);
    setNewSymbolChar('');
    setAddingSymbol(false);
  };

  const handleSaveRule = () => {
    if (!selectedCell) return;
    onUpsertRule(selectedCell.state, selectedCell.symbol, {
      write: draftWrite,
      move: draftMove,
      nextState: draftNext,
    });
    onSelectCell(null);
  };

  const selectedHasRule =
    selectedCell !== null &&
    Boolean(machine.transitions[makeTransitionKey(selectedCell.state, selectedCell.symbol)]);

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Header toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 whitespace-nowrap">
            Transition Table
          </h2>
          <span className="text-xs text-slate-400 whitespace-nowrap">
            {machine.states.length} states · {Object.keys(machine.transitions).length} rules
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {addingState ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                autoFocus
                value={newStateName}
                onChange={(e) => {
                  setNewStateName(e.target.value);
                  setInlineError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmAddState();
                  if (e.key === 'Escape') {
                    setAddingState(false);
                    setInlineError(null);
                  }
                }}
                placeholder="q_new"
                className="w-24 rounded-md border border-blue-400 px-2 py-1 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="button"
                onClick={handleConfirmAddState}
                aria-label="Confirm add state"
                className="rounded-md bg-blue-600 p-1 text-white hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingState(false);
                  setInlineError(null);
                }}
                aria-label="Cancel add state"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAddingState(true);
                setAddingSymbol(false);
                setInlineError(null);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <Plus className="h-3 w-3" />
              State
            </button>
          )}

          {addingSymbol ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                autoFocus
                maxLength={1}
                value={newSymbolChar}
                onChange={(e) => {
                  setNewSymbolChar(e.target.value);
                  setInlineError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmAddSymbol();
                  if (e.key === 'Escape') {
                    setAddingSymbol(false);
                    setInlineError(null);
                  }
                }}
                placeholder="a"
                className="w-12 rounded-md border border-blue-400 px-2 py-1 text-center font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="button"
                onClick={handleConfirmAddSymbol}
                aria-label="Confirm add symbol"
                className="rounded-md bg-blue-600 p-1 text-white hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingSymbol(false);
                  setInlineError(null);
                }}
                aria-label="Cancel add symbol"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAddingSymbol(true);
                setAddingState(false);
                setInlineError(null);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <Plus className="h-3 w-3" />
              Symbol
            </button>
          )}

          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Restore split view' : 'Expand transition table'}
            title={isExpanded ? 'Split view' : 'Expand'}
            className="hidden lg:inline-flex items-center justify-center rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            {isExpanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {inlineError && (
        <div className="border-b border-rose-200 bg-rose-50 px-4 py-1.5 text-xs text-rose-700">
          {inlineError}
        </div>
      )}

      {/* Matrix body */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600">
            <tr>
              <th className="border-b border-r border-slate-200 px-3 py-2 font-medium whitespace-nowrap w-[140px]">
                State
              </th>
              {symbols.map((sym) => {
                const isBlank = sym === machine.blankSymbol;
                return (
                  <th
                    key={sym}
                    className="group border-b border-r border-slate-200 last:border-r-0 px-3 py-2 text-center font-mono font-semibold text-slate-800 whitespace-nowrap min-w-[96px]"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>{displaySymbol(sym, machine.blankSymbol)}</span>
                      {isBlank && (
                        <span className="font-sans text-[10px] font-normal text-slate-400">
                          blank
                        </span>
                      )}
                      {!isBlank && (
                        <button
                          type="button"
                          onClick={() => onRemoveSymbol(sym)}
                          title={`Remove symbol "${sym}"`}
                          className="ml-0.5 text-slate-300 opacity-0 transition-opacity hover:text-rose-600 group-hover:opacity-100"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {machine.states.map((state) => {
              const isStart = machine.startState === state;
              const isAccept = machine.acceptStates.includes(state);
              const isReject = machine.rejectStates.includes(state);
              const isActiveRow = snapshot.state === state;

              return (
                <tr
                  key={state}
                  className={`group/row ${
                    isActiveRow ? 'bg-blue-50/35' : 'bg-white'
                  }`}
                >
                  <td className="border-b border-r border-slate-200 px-3 py-2 align-middle whitespace-nowrap">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono font-semibold ${
                          isAccept
                            ? 'text-emerald-700'
                            : isReject
                              ? 'text-rose-700'
                              : isActiveRow
                                ? 'text-blue-700'
                                : 'text-slate-900'
                        }`}
                      >
                        {state}
                      </span>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onSetStartState(state)}
                          title={isStart ? 'Start state' : 'Set as start state'}
                          className={`rounded px-1 py-0.5 text-[10px] font-semibold transition-colors ${
                            isStart
                              ? 'bg-blue-100 text-blue-700'
                              : 'text-slate-300 opacity-0 hover:bg-slate-100 hover:text-slate-600 group-hover/row:opacity-100'
                          }`}
                        >
                          S
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleAcceptState(state)}
                          title={isAccept ? 'Accept state (click to unset)' : 'Mark as accept state'}
                          className={`rounded px-1 py-0.5 text-[10px] font-semibold transition-colors ${
                            isAccept
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'text-slate-300 opacity-0 hover:bg-emerald-50 hover:text-emerald-700 group-hover/row:opacity-100'
                          }`}
                        >
                          A
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleRejectState(state)}
                          title={isReject ? 'Reject state (click to unset)' : 'Mark as reject state'}
                          className={`rounded px-1 py-0.5 text-[10px] font-semibold transition-colors ${
                            isReject
                              ? 'bg-rose-100 text-rose-700'
                              : 'text-slate-300 opacity-0 hover:bg-rose-50 hover:text-rose-700 group-hover/row:opacity-100'
                          }`}
                        >
                          R
                        </button>
                        {machine.states.length > 1 && !isStart && (
                          <button
                            type="button"
                            onClick={() => onRemoveState(state)}
                            title={`Delete state "${state}"`}
                            className="ml-0.5 rounded p-0.5 text-slate-300 opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover/row:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </td>

                  {symbols.map((sym) => {
                    const key = makeTransitionKey(state, sym);
                    const rule = machine.transitions[key];
                    const isSelected =
                      selectedCell?.state === state && selectedCell?.symbol === sym;
                    const isCurrentLookup =
                      snapshot.state === state &&
                      currentRead === sym &&
                      !isAccept &&
                      !isReject;
                    const isMissingTarget =
                      snapshot.status === 'no_rule' &&
                      snapshot.missingRule?.state === state &&
                      snapshot.missingRule?.readSymbol === sym;
                    const isLastFired =
                      snapshot.lastTransition?.fromState === state &&
                      snapshot.lastTransition?.readSymbol === sym &&
                      snapshot.step > 0;

                    return (
                      <td
                        key={sym}
                        className="border-b border-r border-slate-200 last:border-r-0 p-0 align-middle"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onSelectCell(isSelected ? null : { state, symbol: sym })
                          }
                          className={`flex h-11 w-full items-center justify-center px-2 font-mono text-[11px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                            isMissingTarget
                              ? 'bg-rose-50 text-rose-700 ring-2 ring-inset ring-rose-500 font-semibold'
                              : isSelected
                                ? 'bg-blue-100/80 text-blue-900 ring-2 ring-inset ring-blue-600 font-semibold'
                                : isCurrentLookup
                                  ? 'bg-blue-50 text-blue-800 ring-2 ring-inset ring-blue-500 font-semibold'
                                  : isLastFired
                                    ? 'bg-sky-50/70 text-slate-900'
                                    : rule
                                      ? 'text-slate-700 hover:bg-slate-50'
                                      : 'text-slate-300 hover:bg-slate-50 hover:text-slate-500'
                          }`}
                        >
                          {rule ? (
                            <span className="whitespace-nowrap">
                              {displaySymbol(rule.write, machine.blankSymbol)}
                              <span className="mx-1 text-slate-400">·</span>
                              <span className="text-slate-600">{rule.move}</span>
                              <span className="mx-1 text-slate-400">→</span>
                              <span className="font-medium text-slate-900">
                                {rule.nextState}
                              </span>
                            </span>
                          ) : isAccept ? (
                            <span className="font-sans text-[11px] text-emerald-600/80">
                              accept
                            </span>
                          ) : isReject ? (
                            <span className="font-sans text-[11px] text-rose-600/80">
                              reject
                            </span>
                          ) : (
                            <span>—</span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Inline rule editor tray */}
      {selectedCell ? (
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-medium text-slate-700 whitespace-nowrap">
                Rule{' '}
                <span className="font-mono font-semibold text-blue-700">
                  δ({selectedCell.state}, {displaySymbol(selectedCell.symbol, machine.blankSymbol)})
                </span>
              </span>

              <span className="text-slate-400">=</span>

              <label className="flex items-center gap-1 text-slate-600">
                <span>Write</span>
                <select
                  value={draftWrite}
                  onChange={(e) => setDraftWrite(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  {symbols.map((s) => (
                    <option key={s} value={s}>
                      {displaySymbol(s, machine.blankSymbol)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-1 text-slate-600">
                <span>Move</span>
                <select
                  value={draftMove}
                  onChange={(e) => setDraftMove(e.target.value as MoveDirection)}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="L">L (Left)</option>
                  <option value="R">R (Right)</option>
                  <option value="S">S (Stay)</option>
                </select>
              </label>

              <label className="flex items-center gap-1 text-slate-600">
                <span>Next</span>
                <select
                  value={draftNext}
                  onChange={(e) => setDraftNext(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  {machine.states.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              {selectedHasRule && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteRule(selectedCell.state, selectedCell.symbol);
                    onSelectCell(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectCell(null)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRule}
                className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
              >
                <CornerDownLeft className="h-3 w-3" />
                Save
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-500">
          <span>Click any cell to edit its transition rule</span>
          <span>S = Start · A = Accept · R = Reject</span>
        </div>
      )}
    </div>
  );
}
