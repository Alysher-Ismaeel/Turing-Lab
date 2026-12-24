import { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { MachineDefinition } from '../types/turing';
import { computeAutoLayout } from '../lib/engine';

interface MachineModalProps {
  mode: 'create' | 'edit';
  initialMachine?: MachineDefinition | null;
  onClose: () => void;
  onSave: (machine: MachineDefinition) => void;
}

export function MachineModal({
  mode,
  initialMachine,
  onClose,
  onSave,
}: MachineModalProps) {
  const [name, setName] = useState('');
  const [shortLabel, setShortLabel] = useState('');
  const [description, setDescription] = useState('');
  const [statesText, setStatesText] = useState('q0, q1, accept');
  const [alphabetText, setAlphabetText] = useState('0, 1, _');
  const [blankSymbol, setBlankSymbol] = useState('_');
  const [startState, setStartState] = useState('q0');
  const [acceptText, setAcceptText] = useState('accept');
  const [rejectText, setRejectText] = useState('');
  const [defaultInput, setDefaultInput] = useState('010');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'edit' && initialMachine) {
      setName(initialMachine.name);
      setShortLabel(initialMachine.shortLabel);
      setDescription(initialMachine.description);
      setStatesText(initialMachine.states.join(', '));
      setAlphabetText(initialMachine.alphabet.join(', '));
      setBlankSymbol(initialMachine.blankSymbol);
      setStartState(initialMachine.startState);
      setAcceptText(initialMachine.acceptStates.join(', '));
      setRejectText(initialMachine.rejectStates.join(', '));
      setDefaultInput(initialMachine.defaultInput);
    } else {
      setName('');
      setShortLabel('');
      setDescription('');
      setStatesText('q0, q1, accept');
      setAlphabetText('0, 1, _');
      setBlankSymbol('_');
      setStartState('q0');
      setAcceptText('accept');
      setRejectText('');
      setDefaultInput('010');
    }
    setError(null);
  }, [mode, initialMachine]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter a name for the machine.');
      return;
    }

    const states = Array.from(
      new Set(
        statesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    );
    if (states.length === 0) {
      setError('Define at least one state.');
      return;
    }

    const blank = blankSymbol.length === 1 ? blankSymbol : '_';
    const alphabet = Array.from(
      new Set([
        ...alphabetText
          .split(',')
          .map((s) => s.trim())
          .filter((s) => s.length === 1),
        blank,
      ]),
    );
    if (alphabet.length === 0) {
      setError('Define at least one single-character tape symbol.');
      return;
    }

    const resolvedStart = states.includes(startState.trim()) ? startState.trim() : states[0];
    const acceptStates = acceptText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => states.includes(s));
    const rejectStates = rejectText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => states.includes(s) && !acceptStates.includes(s));

    // Preserve valid existing transitions when editing
    const nextTransitions = { ...(initialMachine?.transitions ?? {}) };
    if (mode === 'edit' && initialMachine) {
      for (const [k, rule] of Object.entries(nextTransitions)) {
        const [st, sym] = k.split('::');
        if (
          !states.includes(st) ||
          !alphabet.includes(sym) ||
          !states.includes(rule.nextState) ||
          !alphabet.includes(rule.write)
        ) {
          delete nextTransitions[k];
        }
      }
    }

    const nodePositions =
      mode === 'edit' && initialMachine?.nodePositions
        ? initialMachine.nodePositions
        : computeAutoLayout(states, resolvedStart, acceptStates, rejectStates);

    const machine: MachineDefinition = {
      id:
        mode === 'edit' && initialMachine
          ? initialMachine.id
          : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      shortLabel: shortLabel.trim() || 'Custom',
      description:
        description.trim() || 'Custom single-tape deterministic Turing machine.',
      category: 'custom',
      complexityNote: initialMachine?.complexityNote,
      states,
      alphabet,
      blankSymbol: blank,
      startState: resolvedStart,
      acceptStates,
      rejectStates,
      transitions: nextTransitions,
      sampleInputs:
        mode === 'edit' && initialMachine && initialMachine.sampleInputs.length > 0
          ? initialMachine.sampleInputs
          : defaultInput
            ? [{ label: defaultInput, value: defaultInput }]
            : [],
      defaultInput,
      defaultHead: initialMachine?.defaultHead ?? 0,
      nodePositions,
      updatedAt: Date.now(),
    };

    onSave(machine);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="machine-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 id="machine-modal-title" className="text-base font-semibold text-slate-900">
            {mode === 'edit' ? 'Edit Machine Definition' : 'New Custom Machine'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="sm:col-span-2 block">
              <span className="text-xs font-medium text-slate-700">Machine name</span>
              <input
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Even Parity Checker"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Short formula</span>
              <input
                type="text"
                value={shortLabel}
                onChange={(e) => setShortLabel(e.target.value)}
                placeholder="e.g. #1 mod 2"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Description</span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe what this machine accepts or computes"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="sm:col-span-2 block">
              <span className="text-xs font-medium text-slate-700">
                States (comma-separated)
              </span>
              <input
                type="text"
                value={statesText}
                onChange={(e) => setStatesText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Start state</span>
              <input
                type="text"
                value={startState}
                onChange={(e) => setStartState(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="sm:col-span-2 block">
              <span className="text-xs font-medium text-slate-700">
                Tape alphabet (comma-separated)
              </span>
              <input
                type="text"
                value={alphabetText}
                onChange={(e) => setAlphabetText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Blank symbol</span>
              <input
                type="text"
                maxLength={1}
                value={blankSymbol}
                onChange={(e) => setBlankSymbol(e.target.value || '_')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Accept states</span>
              <input
                type="text"
                value={acceptText}
                onChange={(e) => setAcceptText(e.target.value)}
                placeholder="accept"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Reject states</span>
              <input
                type="text"
                value={rejectText}
                onChange={(e) => setRejectText(e.target.value)}
                placeholder="optional"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Default input</span>
              <input
                type="text"
                value={defaultInput}
                onChange={(e) => setDefaultInput(e.target.value)}
                placeholder="010"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {mode === 'edit' ? 'Save Changes' : 'Create Machine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
