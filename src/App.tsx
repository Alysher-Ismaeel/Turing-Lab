import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, RotateCcw } from 'lucide-react';
import {
  AppView,
  ExecutionSnapshot,
  MachineDefinition,
  NodePosition,
  TransitionRule,
} from './types/turing';
import { PRESET_MACHINES } from './lib/presets';
import {
  createInitialSnapshot,
  getCellSymbol,
  makeTransitionKey,
  parseTransitionKey,
  runToHalt,
  setCellSymbol,
  stepMachine,
} from './lib/engine';
import {
  loadActiveMachineId,
  loadCustomMachines,
  loadPreferences,
  loadPresetPositions,
  saveActiveMachineId,
  saveCustomMachines,
  savePreferences,
  savePresetPositions,
} from './lib/storage';
import { TopBar } from './components/TopBar';
import { TapeStage } from './components/TapeStage';
import { PlaybackDeck } from './components/PlaybackDeck';
import { TransitionTable } from './components/TransitionTable';
import { StateGraph } from './components/StateGraph';
import { PresetsView } from './components/PresetsView';
import { TraceView } from './components/TraceView';
import { ReferenceView } from './components/ReferenceView';
import { MachineModal } from './components/MachineModal';

export default function App() {
  // Persistent library state
  const [customMachines, setCustomMachines] = useState<MachineDefinition[]>(() =>
    loadCustomMachines(),
  );
  const [presetOverrides, setPresetOverrides] = useState<
    Record<string, MachineDefinition>
  >({});
  const [presetPositions, setPresetPositions] = useState<
    Record<string, Record<string, NodePosition>>
  >(() => loadPresetPositions());

  const allPresets = useMemo(
    () =>
      PRESET_MACHINES.map((p) => {
        const overridden = presetOverrides[p.id] ?? p;
        const savedPos = presetPositions[p.id];
        if (!savedPos) return overridden;
        return {
          ...overridden,
          nodePositions: { ...(overridden.nodePositions ?? {}), ...savedPos },
        };
      }),
    [presetOverrides, presetPositions],
  );

  const allMachines = useMemo(
    () => [...allPresets, ...customMachines],
    [allPresets, customMachines],
  );

  const [activeMachineId, setActiveMachineId] = useState<string>(() => {
    const savedId = loadActiveMachineId();
    if (savedId) {
      const existsInPresets = PRESET_MACHINES.some((p) => p.id === savedId);
      const existsInCustom = loadCustomMachines().some((c) => c.id === savedId);
      if (existsInPresets || existsInCustom) return savedId;
    }
    return PRESET_MACHINES[0].id;
  });

  const activeMachine = useMemo(
    () => allMachines.find((m) => m.id === activeMachineId) ?? PRESET_MACHINES[0],
    [allMachines, activeMachineId],
  );

  const isPresetModified = Boolean(presetOverrides[activeMachine.id]);

  // Preferences
  const initialPrefs = useMemo(() => loadPreferences(), []);
  const [speedMs, setSpeedMs] = useState<number>(initialPrefs.speedMs);
  const [stepLimit, setStepLimit] = useState<number>(initialPrefs.stepLimit);

  // Navigation & layout
  const [activeView, setActiveView] = useState<AppView>('simulator');
  const [expandedPane, setExpandedPane] = useState<'none' | 'table' | 'graph'>('none');
  const [mobilePane, setMobilePane] = useState<'table' | 'graph'>('table');
  const [selectedCell, setSelectedCell] = useState<{
    state: string;
    symbol: string;
  } | null>(null);

  // Modal state
  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    machine: MachineDefinition | null;
  }>({ open: false, mode: 'create', machine: null });

  // Notification banner (non-intrusive transient feedback)
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2800);
  }, []);

  // Tape & simulation execution state
  const [inputString, setInputString] = useState<string>(
    () => activeMachine.defaultInput,
  );
  const [initialHead, setInitialHead] = useState<number>(
    () => activeMachine.defaultHead ?? 0,
  );
  const [history, setHistory] = useState<ExecutionSnapshot[]>(() => [
    createInitialSnapshot(
      activeMachine,
      activeMachine.defaultInput,
      activeMachine.defaultHead ?? 0,
    ),
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const currentSnapshot = history[historyIndex] ?? history[history.length - 1];

  // Refs for stable playback loop
  const machineRef = useRef(activeMachine);
  machineRef.current = activeMachine;
  const stepLimitRef = useRef(stepLimit);
  stepLimitRef.current = stepLimit;

  // Persist changes to localStorage
  useEffect(() => {
    saveCustomMachines(customMachines);
  }, [customMachines]);

  useEffect(() => {
    savePresetPositions(presetPositions);
  }, [presetPositions]);

  useEffect(() => {
    saveActiveMachineId(activeMachine.id);
  }, [activeMachine.id]);

  useEffect(() => {
    savePreferences({ speedMs, stepLimit });
  }, [speedMs, stepLimit]);

  // Reset helper
  const resetToInput = useCallback(
    (machine: MachineDefinition, nextInput: string, nextHead = 0) => {
      setIsPlaying(false);
      const snap = createInitialSnapshot(machine, nextInput, nextHead);
      setHistory([snap]);
      setHistoryIndex(0);
    },
    [],
  );

  // Switch active machine
  const selectMachine = useCallback(
    (id: string, targetView: AppView = 'simulator') => {
      const found = allMachines.find((m) => m.id === id);
      if (!found) return;
      setIsPlaying(false);
      setActiveMachineId(id);
      setInputString(found.defaultInput);
      setInitialHead(found.defaultHead ?? 0);
      setHistory([
        createInitialSnapshot(found, found.defaultInput, found.defaultHead ?? 0),
      ]);
      setHistoryIndex(0);
      setSelectedCell(null);
      setActiveView(targetView);
    },
    [allMachines],
  );

  // Step forward (truncating redo branch if user scrubbed backwards)
  const handleStepForward = useCallback(() => {
    setHistory((prev) => {
      const base = prev.slice(0, historyIndex + 1);
      const last = base[base.length - 1];
      let next = stepMachine(machineRef.current, last, stepLimitRef.current);

      // Re-evaluate if user previously fixed a missing rule
      if (last.status === 'no_rule') {
        const read = getCellSymbol(
          last.tape,
          last.head,
          machineRef.current.blankSymbol,
        );
        if (
          machineRef.current.transitions[makeTransitionKey(last.state, read)]
        ) {
          const cleared: ExecutionSnapshot = {
            ...last,
            status: 'paused',
            missingRule: null,
          };
          next = stepMachine(
            machineRef.current,
            cleared,
            stepLimitRef.current,
          );
        }
      }

      if (next === last) {
        setIsPlaying(false);
        return prev;
      }

      const updated = [...base, next];
      setHistoryIndex(updated.length - 1);

      if (
        next.status === 'accepted' ||
        next.status === 'rejected' ||
        next.status === 'halted' ||
        next.status === 'no_rule' ||
        next.status === 'step_limit'
      ) {
        setIsPlaying(false);
      }
      return updated;
    });
  }, [historyIndex]);

  const handleStepBack = useCallback(() => {
    setIsPlaying(false);
    setHistoryIndex((idx) => Math.max(0, idx - 1));
  }, []);

  const handleReset = useCallback(() => {
    resetToInput(activeMachine, inputString, initialHead);
  }, [activeMachine, inputString, initialHead, resetToInput]);

  const handlePlayToggle = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    const snap = history[historyIndex] ?? history[history.length - 1];
    if (
      snap.status === 'accepted' ||
      snap.status === 'rejected' ||
      snap.status === 'halted'
    ) {
      return;
    }
    if (snap.status === 'step_limit') {
      showNotice(`Reached step limit (${stepLimit}). Increase limit or reset.`);
      return;
    }
    setIsPlaying(true);
  }, [isPlaying, history, historyIndex, stepLimit, showNotice]);

  const handleRunToHalt = useCallback(() => {
    setIsPlaying(false);
    const base = history.slice(0, historyIndex + 1);
    const result = runToHalt(activeMachine, base, stepLimit);
    setHistory(result);
    setHistoryIndex(result.length - 1);
    const end = result[result.length - 1];
    if (end.status === 'step_limit') {
      showNotice(`Stopped at safety limit of ${stepLimit} steps.`);
    }
  }, [activeMachine, history, historyIndex, stepLimit, showNotice]);

  // Continuous playback interval
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      handleStepForward();
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMs, handleStepForward]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalState.open || activeView !== 'simulator') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handlePlayToggle();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        handleStepForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepBack();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    modalState.open,
    activeView,
    handlePlayToggle,
    handleStepForward,
    handleStepBack,
    handleReset,
  ]);

  // Direct cell editing on tape
  const handleEditCell = useCallback(
    (index: number, symbol: string) => {
      setIsPlaying(false);
      setHistory((prev) => {
        const base = prev.slice(0, historyIndex + 1);
        const curr = base[base.length - 1];
        const nextTape = setCellSymbol(
          curr.tape,
          index,
          symbol,
          activeMachine.blankSymbol,
        );
        const updatedCurr: ExecutionSnapshot = {
          ...curr,
          tape: nextTape,
          status:
            curr.status === 'no_rule' || curr.status === 'step_limit'
              ? 'paused'
              : curr.status,
          missingRule: null,
        };
        base[base.length - 1] = updatedCurr;
        return base;
      });
    },
    [activeMachine.blankSymbol, historyIndex],
  );

  // Mutate active machine (updates customMachines or records presetOverride)
  const mutateActiveMachine = useCallback(
    (updater: (machine: MachineDefinition) => MachineDefinition) => {
      const updated = { ...updater(activeMachine), updatedAt: Date.now() };
      if (activeMachine.category === 'custom') {
        setCustomMachines((prev) =>
          prev.map((m) => (m.id === updated.id ? updated : m)),
        );
      } else {
        setPresetOverrides((prev) => ({
          ...prev,
          [updated.id]: updated,
        }));
      }
    },
    [activeMachine],
  );

  // Rule & state editors (bidirectional across Table & Graph)
  const handleUpsertRule = useCallback(
    (state: string, readSymbol: string, rule: TransitionRule) => {
      mutateActiveMachine((m) => ({
        ...m,
        transitions: {
          ...m.transitions,
          [makeTransitionKey(state, readSymbol)]: rule,
        },
      }));
      // Clear no_rule status if the user just added that exact rule
      if (
        currentSnapshot.status === 'no_rule' &&
        currentSnapshot.missingRule?.state === state &&
        currentSnapshot.missingRule?.readSymbol === readSymbol
      ) {
        setHistory((prev) => {
          const next = [...prev];
          const idx = Math.min(historyIndex, next.length - 1);
          next[idx] = { ...next[idx], status: 'paused', missingRule: null };
          return next;
        });
      }
    },
    [mutateActiveMachine, currentSnapshot, historyIndex],
  );

  const handleDeleteRule = useCallback(
    (state: string, readSymbol: string) => {
      mutateActiveMachine((m) => {
        const next = { ...m.transitions };
        delete next[makeTransitionKey(state, readSymbol)];
        return { ...m, transitions: next };
      });
    },
    [mutateActiveMachine],
  );

  const handleAddState = useCallback(
    (name: string): string | null => {
      if (!name) return 'Enter a state name.';
      if (name.includes('::')) return 'State name cannot include "::".';
      if (activeMachine.states.includes(name)) return `State "${name}" already exists.`;
      mutateActiveMachine((m) => ({
        ...m,
        states: [...m.states, name],
      }));
      return null;
    },
    [activeMachine.states, mutateActiveMachine],
  );

  const handleRemoveState = useCallback(
    (state: string) => {
      if (activeMachine.states.length <= 1 || state === activeMachine.startState) return;
      mutateActiveMachine((m) => {
        const nextTransitions: Record<string, TransitionRule> = {};
        for (const [k, rule] of Object.entries(m.transitions)) {
          const { state: from } = parseTransitionKey(k);
          if (from !== state && rule.nextState !== state) {
            nextTransitions[k] = rule;
          }
        }
        return {
          ...m,
          states: m.states.filter((s) => s !== state),
          acceptStates: m.acceptStates.filter((s) => s !== state),
          rejectStates: m.rejectStates.filter((s) => s !== state),
          transitions: nextTransitions,
        };
      });
      if (selectedCell?.state === state) setSelectedCell(null);
    },
    [activeMachine.states.length, activeMachine.startState, mutateActiveMachine, selectedCell],
  );

  const handleAddSymbol = useCallback(
    (symbol: string): string | null => {
      if (!symbol || symbol.length !== 1) return 'Enter a single character.';
      if (activeMachine.alphabet.includes(symbol)) {
        return `Symbol "${symbol}" is already in the alphabet.`;
      }
      mutateActiveMachine((m) => ({
        ...m,
        alphabet: [...m.alphabet, symbol],
      }));
      return null;
    },
    [activeMachine.alphabet, mutateActiveMachine],
  );

  const handleRemoveSymbol = useCallback(
    (symbol: string) => {
      if (symbol === activeMachine.blankSymbol) return;
      mutateActiveMachine((m) => {
        const nextTransitions: Record<string, TransitionRule> = {};
        for (const [k, rule] of Object.entries(m.transitions)) {
          const { symbol: read } = parseTransitionKey(k);
          if (read !== symbol && rule.write !== symbol) {
            nextTransitions[k] = rule;
          }
        }
        return {
          ...m,
          alphabet: m.alphabet.filter((s) => s !== symbol),
          transitions: nextTransitions,
        };
      });
      if (selectedCell?.symbol === symbol) setSelectedCell(null);
    },
    [activeMachine.blankSymbol, mutateActiveMachine, selectedCell],
  );

  const handleSetStartState = useCallback(
    (state: string) => {
      mutateActiveMachine((m) => ({ ...m, startState: state }));
    },
    [mutateActiveMachine],
  );

  const handleToggleAcceptState = useCallback(
    (state: string) => {
      mutateActiveMachine((m) => {
        const exists = m.acceptStates.includes(state);
        return {
          ...m,
          acceptStates: exists
            ? m.acceptStates.filter((s) => s !== state)
            : [...m.acceptStates, state],
          rejectStates: m.rejectStates.filter((s) => s !== state),
        };
      });
    },
    [mutateActiveMachine],
  );

  const handleToggleRejectState = useCallback(
    (state: string) => {
      mutateActiveMachine((m) => {
        const exists = m.rejectStates.includes(state);
        return {
          ...m,
          rejectStates: exists
            ? m.rejectStates.filter((s) => s !== state)
            : [...m.rejectStates, state],
          acceptStates: m.acceptStates.filter((s) => s !== state),
        };
      });
    },
    [mutateActiveMachine],
  );

  // Graph node dragging & auto layout
  const handleMoveNode = useCallback(
    (state: string, pos: NodePosition) => {
      if (activeMachine.category === 'preset') {
        setPresetPositions((prev) => ({
          ...prev,
          [activeMachine.id]: {
            ...(prev[activeMachine.id] ?? {}),
            [state]: pos,
          },
        }));
      } else {
        setCustomMachines((prev) =>
          prev.map((m) =>
            m.id === activeMachine.id
              ? {
                  ...m,
                  nodePositions: { ...(m.nodePositions ?? {}), [state]: pos },
                }
              : m,
          ),
        );
      }
    },
    [activeMachine.category, activeMachine.id],
  );

  const handleAutoLayout = useCallback(
    (positions: Record<string, NodePosition>) => {
      if (activeMachine.category === 'preset') {
        setPresetPositions((prev) => ({
          ...prev,
          [activeMachine.id]: positions,
        }));
      } else {
        setCustomMachines((prev) =>
          prev.map((m) =>
            m.id === activeMachine.id ? { ...m, nodePositions: positions } : m,
          ),
        );
      }
    },
    [activeMachine.category, activeMachine.id],
  );

  // Save modified preset as a new custom machine
  const handleSaveCopyAsCustom = useCallback(
    (source: MachineDefinition) => {
      const copy: MachineDefinition = {
        ...source,
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `${source.name} (Copy)`,
        category: 'custom',
        transitions: { ...source.transitions },
        nodePositions: source.nodePositions ? { ...source.nodePositions } : undefined,
        updatedAt: Date.now(),
      };
      setCustomMachines((prev) => [copy, ...prev]);
      setActiveMachineId(copy.id);
      if (presetOverrides[source.id]) {
        setPresetOverrides((prev) => {
          const next = { ...prev };
          delete next[source.id];
          return next;
        });
      }
      setActiveView('simulator');
      showNotice(`Saved "${copy.name}" locally.`);
    },
    [presetOverrides, showNotice],
  );

  const handleRevertPreset = useCallback(() => {
    setPresetOverrides((prev) => {
      const next = { ...prev };
      delete next[activeMachine.id];
      return next;
    });
    const original = PRESET_MACHINES.find((p) => p.id === activeMachine.id);
    if (original) {
      resetToInput(original, inputString, initialHead);
    }
    showNotice('Reverted preset to original rules.');
  }, [activeMachine.id, inputString, initialHead, resetToInput, showNotice]);

  // Modal save handler
  const handleSaveModalMachine = useCallback(
    (machine: MachineDefinition) => {
      if (modalState.mode === 'edit') {
        setCustomMachines((prev) =>
          prev.map((m) => (m.id === machine.id ? machine : m)),
        );
        if (activeMachineId === machine.id) {
          resetToInput(machine, machine.defaultInput, machine.defaultHead ?? 0);
          setInputString(machine.defaultInput);
          setInitialHead(machine.defaultHead ?? 0);
        }
        showNotice(`Updated "${machine.name}".`);
      } else {
        setCustomMachines((prev) => [machine, ...prev]);
        setActiveMachineId(machine.id);
        setInputString(machine.defaultInput);
        setInitialHead(machine.defaultHead ?? 0);
        setHistory([
          createInitialSnapshot(machine, machine.defaultInput, machine.defaultHead ?? 0),
        ]);
        setHistoryIndex(0);
        setActiveView('simulator');
        showNotice(`Created "${machine.name}".`);
      }
      setModalState({ open: false, mode: 'create', machine: null });
    },
    [modalState.mode, activeMachineId, resetToInput, showNotice],
  );

  const handleDeleteCustomMachine = useCallback(
    (id: string) => {
      setCustomMachines((prev) => prev.filter((m) => m.id !== id));
      if (activeMachineId === id) {
        const fallback = PRESET_MACHINES[0];
        setActiveMachineId(fallback.id);
        setInputString(fallback.defaultInput);
        setInitialHead(fallback.defaultHead ?? 0);
        setHistory([
          createInitialSnapshot(fallback, fallback.defaultInput, fallback.defaultHead ?? 0),
        ]);
        setHistoryIndex(0);
      }
      showNotice('Deleted custom machine.');
    },
    [activeMachineId, showNotice],
  );

  const handleImportMachine = useCallback(
    (machine: MachineDefinition) => {
      setCustomMachines((prev) => [machine, ...prev]);
      setActiveMachineId(machine.id);
      setInputString(machine.defaultInput);
      setInitialHead(machine.defaultHead ?? 0);
      setHistory([
        createInitialSnapshot(machine, machine.defaultInput, machine.defaultHead ?? 0),
      ]);
      setHistoryIndex(0);
      setActiveView('simulator');
      showNotice(`Imported "${machine.name}".`);
    },
    [showNotice],
  );

  // Sync display status: show 'running' while playback timer is active
  const displaySnapshot: ExecutionSnapshot = isPlaying
    ? { ...currentSnapshot, status: 'running' }
    : currentSnapshot;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onNewMachine={() =>
          setModalState({ open: true, mode: 'create', machine: null })
        }
      />

      <main className="flex-1">
        {activeView === 'simulator' && (
          <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6 space-y-4">
            {/* Compact machine selector header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 min-w-0">
                <label htmlFor="machine-selector" className="sr-only">
                  Select Turing machine
                </label>
                <select
                  id="machine-selector"
                  value={activeMachine.id}
                  onChange={(e) => selectMachine(e.target.value, 'simulator')}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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

                <span className="text-xs text-slate-500 hidden sm:inline">
                  {activeMachine.complexityNote ?? 'Custom machine'}
                </span>

                {isPresetModified && (
                  <span className="inline-flex items-center gap-2 text-xs text-amber-700 font-medium">
                    <span>Modified</span>
                    <button
                      type="button"
                      onClick={() => handleSaveCopyAsCustom(activeMachine)}
                      className="inline-flex items-center gap-1 underline decoration-amber-400 underline-offset-2 hover:text-amber-900"
                    >
                      <Copy className="h-3 w-3" />
                      Save copy
                    </button>
                    <button
                      type="button"
                      onClick={handleRevertPreset}
                      className="inline-flex items-center gap-1 text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Revert
                    </button>
                  </span>
                )}
              </div>

              {notice && (
                <div
                  role="status"
                  className="text-xs font-medium text-blue-700"
                >
                  {notice}
                </div>
              )}
            </div>

            {/* Interactive Tape */}
            <TapeStage
              machine={activeMachine}
              snapshot={displaySnapshot}
              inputString={inputString}
              initialHead={initialHead}
              isPlaying={isPlaying}
              speedMs={speedMs}
              onInputStringChange={(val) => {
                setInputString(val);
                resetToInput(activeMachine, val, initialHead);
              }}
              onInitialHeadChange={(h) => {
                setInitialHead(h);
                resetToInput(activeMachine, inputString, h);
              }}
              onLoadSample={(val, headStart = 0) => {
                setInputString(val);
                setInitialHead(headStart);
                resetToInput(activeMachine, val, headStart);
              }}
              onEditCell={handleEditCell}
            />

            {/* Step-by-step Playback Deck */}
            <PlaybackDeck
              machine={activeMachine}
              snapshot={displaySnapshot}
              canStepBack={historyIndex > 0}
              isPlaying={isPlaying}
              speedMs={speedMs}
              stepLimit={stepLimit}
              onPlayToggle={handlePlayToggle}
              onStepForward={handleStepForward}
              onStepBack={handleStepBack}
              onReset={handleReset}
              onRunToHalt={handleRunToHalt}
              onSpeedChange={setSpeedMs}
              onStepLimitChange={setStepLimit}
              onFocusMissingRule={(state, symbol) => {
                setSelectedCell({ state, symbol });
                setMobilePane('table');
                if (expandedPane === 'graph') setExpandedPane('none');
              }}
            />

            {/* Mobile segmented tabs for Table vs Graph */}
            <div className="flex lg:hidden items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMobilePane('table')}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mobilePane === 'table'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Transition Table
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('graph')}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mobilePane === 'graph'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                State Graph
              </button>
            </div>

            {/* Synchronized Transition Table & State Graph Split Workbench */}
            <div
              className={`grid gap-4 items-stretch min-h-[420px] ${
                expandedPane === 'none'
                  ? 'grid-cols-1 lg:grid-cols-2'
                  : 'grid-cols-1'
              }`}
            >
              {(expandedPane === 'none' || expandedPane === 'table') && (
                <div
                  className={`${
                    mobilePane === 'table' ? 'block' : 'hidden lg:block'
                  } min-h-[380px]`}
                >
                  <TransitionTable
                    machine={activeMachine}
                    snapshot={displaySnapshot}
                    selectedCell={selectedCell}
                    isExpanded={expandedPane === 'table'}
                    onToggleExpand={() =>
                      setExpandedPane((p) => (p === 'table' ? 'none' : 'table'))
                    }
                    onSelectCell={setSelectedCell}
                    onUpsertRule={handleUpsertRule}
                    onDeleteRule={handleDeleteRule}
                    onAddState={handleAddState}
                    onRemoveState={handleRemoveState}
                    onAddSymbol={handleAddSymbol}
                    onRemoveSymbol={handleRemoveSymbol}
                    onSetStartState={handleSetStartState}
                    onToggleAcceptState={handleToggleAcceptState}
                    onToggleRejectState={handleToggleRejectState}
                  />
                </div>
              )}

              {(expandedPane === 'none' || expandedPane === 'graph') && (
                <div
                  className={`${
                    mobilePane === 'graph' ? 'block' : 'hidden lg:block'
                  } min-h-[380px]`}
                >
                  <StateGraph
                    machine={activeMachine}
                    snapshot={displaySnapshot}
                    selectedCell={selectedCell}
                    isExpanded={expandedPane === 'graph'}
                    onToggleExpand={() =>
                      setExpandedPane((p) => (p === 'graph' ? 'none' : 'graph'))
                    }
                    onSelectRule={(cell) => {
                      setSelectedCell(cell);
                      setMobilePane('table');
                    }}
                    onMoveNode={handleMoveNode}
                    onAutoLayout={handleAutoLayout}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {activeView === 'presets' && (
          <PresetsView
            presets={allPresets}
            customMachines={customMachines}
            activeMachineId={activeMachine.id}
            onSelectMachine={(id) => selectMachine(id, 'simulator')}
            onDuplicateMachine={handleSaveCopyAsCustom}
            onEditCustomMachine={(m) =>
              setModalState({ open: true, mode: 'edit', machine: m })
            }
            onDeleteCustomMachine={handleDeleteCustomMachine}
            onImportMachine={handleImportMachine}
            onNewMachine={() =>
              setModalState({ open: true, mode: 'create', machine: null })
            }
          />
        )}

        {activeView === 'trace' && (
          <TraceView
            machine={activeMachine}
            history={history}
            activeStepIndex={historyIndex}
            onJumpToStep={(idx) => {
              setIsPlaying(false);
              setHistoryIndex(idx);
              setActiveView('simulator');
            }}
            onReturnToSimulator={() => setActiveView('simulator')}
            onReset={handleReset}
          />
        )}

        {activeView === 'reference' && <ReferenceView />}
      </main>

      {modalState.open && (
        <MachineModal
          mode={modalState.mode}
          initialMachine={modalState.machine}
          onClose={() =>
            setModalState({ open: false, mode: 'create', machine: null })
          }
          onSave={handleSaveModalMachine}
        />
      )}
    </div>
  );
}
