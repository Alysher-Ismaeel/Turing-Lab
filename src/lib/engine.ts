import {
  ExecutionSnapshot,
  MachineDefinition,
  MoveDirection,
  NodePosition,
  SimulationStatus,
  SparseTape,
  TransitionRule,
} from '../types/turing';

export const TRANSITION_SEP = '::';

export function makeTransitionKey(state: string, symbol: string): string {
  return `${state}${TRANSITION_SEP}${symbol}`;
}

export function parseTransitionKey(key: string): { state: string; symbol: string } {
  const idx = key.indexOf(TRANSITION_SEP);
  if (idx === -1) {
    return { state: key, symbol: '' };
  }
  return {
    state: key.slice(0, idx),
    symbol: key.slice(idx + TRANSITION_SEP.length),
  };
}

export function displaySymbol(symbol: string, blankSymbol: string): string {
  if (symbol === blankSymbol && (symbol === '_' || symbol === ' ')) {
    return '␣';
  }
  if (symbol === ' ') {
    return '␣';
  }
  return symbol;
}

export function getCellSymbol(tape: SparseTape, index: number, blankSymbol: string): string {
  const val = tape[String(index)];
  return val !== undefined ? val : blankSymbol;
}

export function setCellSymbol(
  tape: SparseTape,
  index: number,
  symbol: string,
  blankSymbol: string,
): SparseTape {
  const next: SparseTape = { ...tape };
  if (symbol === blankSymbol) {
    delete next[String(index)];
  } else {
    next[String(index)] = symbol;
  }
  return next;
}

export function buildTapeFromString(
  input: string,
  blankSymbol: string,
  startOffset = 0,
): { tape: SparseTape; invalidSymbols: string[] } {
  const tape: SparseTape = {};
  const invalid: string[] = [];
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch !== blankSymbol) {
      tape[String(startOffset + i)] = ch;
    }
  }
  return { tape, invalidSymbols: invalid };
}

export function validateInputString(input: string, machine: MachineDefinition): string[] {
  const allowed = new Set([...machine.alphabet, machine.blankSymbol]);
  const invalid = new Set<string>();
  for (let i = 0; i < input.length; i++) {
    if (!allowed.has(input[i])) {
      invalid.add(input[i]);
    }
  }
  return Array.from(invalid);
}

export function getTerminalStatus(
  machine: MachineDefinition,
  state: string,
): SimulationStatus | null {
  if (machine.acceptStates.includes(state)) return 'accepted';
  if (machine.rejectStates.includes(state)) return 'rejected';
  return null;
}

export function createInitialSnapshot(
  machine: MachineDefinition,
  input: string,
  headStart = 0,
): ExecutionSnapshot {
  const { tape } = buildTapeFromString(input, machine.blankSymbol, 0);
  const terminal = getTerminalStatus(machine, machine.startState);
  return {
    step: 0,
    state: machine.startState,
    head: headStart,
    tape,
    status: terminal ?? 'ready',
    lastTransition: null,
    missingRule: null,
  };
}

export function stepMachine(
  machine: MachineDefinition,
  snapshot: ExecutionSnapshot,
  stepLimit: number,
): ExecutionSnapshot {
  if (
    snapshot.status === 'accepted' ||
    snapshot.status === 'rejected' ||
    snapshot.status === 'halted'
  ) {
    return snapshot;
  }

  // Check if current state is terminal before attempting a transition
  const existingTerminal = getTerminalStatus(machine, snapshot.state);
  if (existingTerminal) {
    return {
      ...snapshot,
      status: existingTerminal,
      missingRule: null,
    };
  }

  if (snapshot.step >= stepLimit) {
    return {
      ...snapshot,
      status: 'step_limit',
      missingRule: null,
    };
  }

  const readSymbol = getCellSymbol(snapshot.tape, snapshot.head, machine.blankSymbol);
  const key = makeTransitionKey(snapshot.state, readSymbol);
  const rule = machine.transitions[key];

  if (!rule) {
    return {
      ...snapshot,
      status: 'no_rule',
      missingRule: { state: snapshot.state, readSymbol },
    };
  }

  const nextTape = setCellSymbol(snapshot.tape, snapshot.head, rule.write, machine.blankSymbol);
  const delta = rule.move === 'L' ? -1 : rule.move === 'R' ? 1 : 0;
  const nextHead = snapshot.head + delta;
  const nextStep = snapshot.step + 1;

  const terminalAfter = getTerminalStatus(machine, rule.nextState);
  let nextStatus: SimulationStatus = 'paused';
  if (terminalAfter) {
    nextStatus = terminalAfter;
  } else if (nextStep >= stepLimit) {
    nextStatus = 'step_limit';
  }

  return {
    step: nextStep,
    state: rule.nextState,
    head: nextHead,
    tape: nextTape,
    status: nextStatus,
    lastTransition: {
      fromState: snapshot.state,
      readSymbol,
      writeSymbol: rule.write,
      move: rule.move,
      nextState: rule.nextState,
      headBefore: snapshot.head,
      headAfter: nextHead,
    },
    missingRule: null,
  };
}

export function runToHalt(
  machine: MachineDefinition,
  history: ExecutionSnapshot[],
  stepLimit: number,
): ExecutionSnapshot[] {
  const nextHistory = [...history];
  let current = nextHistory[nextHistory.length - 1];

  // If paused at a previous step limit or no_rule, don't loop infinitely
  if (
    current.status === 'accepted' ||
    current.status === 'rejected' ||
    current.status === 'halted' ||
    current.status === 'step_limit'
  ) {
    return nextHistory;
  }

  // Re-evaluate if user fixed a missing rule
  if (current.status === 'no_rule') {
    const read = getCellSymbol(current.tape, current.head, machine.blankSymbol);
    if (!machine.transitions[makeTransitionKey(current.state, read)]) {
      return nextHistory;
    }
    current = { ...current, status: 'paused', missingRule: null };
    nextHistory[nextHistory.length - 1] = current;
  }

  const maxIterations = Math.max(0, stepLimit - current.step + 1);
  for (let i = 0; i < maxIterations; i++) {
    const next = stepMachine(machine, current, stepLimit);
    if (next === current) break;
    nextHistory.push(next);
    current = next;
    if (
      current.status === 'accepted' ||
      current.status === 'rejected' ||
      current.status === 'halted' ||
      current.status === 'no_rule' ||
      current.status === 'step_limit'
    ) {
      break;
    }
  }
  return nextHistory;
}

export function getTapeBounds(tape: SparseTape, head: number): { min: number; max: number } {
  const keys = Object.keys(tape).map(Number);
  let min = head;
  let max = head;
  for (const k of keys) {
    if (k < min) min = k;
    if (k > max) max = k;
  }
  return { min, max };
}

export function formatTapeContent(tape: SparseTape, blankSymbol: string): string {
  const keys = Object.keys(tape)
    .map(Number)
    .sort((a, b) => a - b);
  if (keys.length === 0) return '';
  const min = keys[0];
  const max = keys[keys.length - 1];
  let out = '';
  for (let i = min; i <= max; i++) {
    out += getCellSymbol(tape, i, blankSymbol);
  }
  return out;
}

export function formatTapeWindow(
  tape: SparseTape,
  head: number,
  blankSymbol: string,
  radius = 4,
): { left: string; active: string; right: string } {
  let left = '';
  for (let i = head - radius; i < head; i++) {
    left += displaySymbol(getCellSymbol(tape, i, blankSymbol), blankSymbol);
  }
  const active = displaySymbol(getCellSymbol(tape, head, blankSymbol), blankSymbol);
  let right = '';
  for (let i = head + 1; i <= head + radius; i++) {
    right += displaySymbol(getCellSymbol(tape, i, blankSymbol), blankSymbol);
  }
  return { left, active, right };
}

export function formatDirectionLabel(dir: MoveDirection): string {
  if (dir === 'L') return 'Left';
  if (dir === 'R') return 'Right';
  return 'Stay';
}

export function countWrittenSymbols(tape: SparseTape, symbol: string): number {
  let count = 0;
  for (const val of Object.values(tape)) {
    if (val === symbol) count++;
  }
  return count;
}

export function computeAutoLayout(
  states: string[],
  startState: string,
  acceptStates: string[],
  rejectStates: string[],
  width = 760,
  height = 380,
): Record<string, NodePosition> {
  const positions: Record<string, NodePosition> = {};
  const count = states.length;
  if (count === 0) return positions;

  if (count === 1) {
    positions[states[0]] = { x: width / 2, y: height / 2 };
    return positions;
  }

  // Order nicely: start on left, intermediate in middle, accept/reject on right
  const normals = states.filter(
    (s) => s !== startState && !acceptStates.includes(s) && !rejectStates.includes(s),
  );
  const terminals = states.filter(
    (s) => s !== startState && (acceptStates.includes(s) || rejectStates.includes(s)),
  );
  const ordered = [startState, ...normals, ...terminals].filter((s) => states.includes(s));

  if (count <= 5) {
    const cx = width / 2;
    const cy = height / 2;
    const rx = Math.min(270, width * 0.36);
    const ry = Math.min(115, height * 0.31);
    ordered.forEach((state, idx) => {
      // Start at 180 degrees (left), go clockwise
      const angle = Math.PI + (idx / ordered.length) * Math.PI * 2;
      positions[state] = {
        x: Math.round(cx + rx * Math.cos(angle)),
        y: Math.round(cy + ry * Math.sin(angle)),
      };
    });
    return positions;
  }

  // Multi-row serpentine / ellipse layout for larger machines
  const cx = width / 2;
  const cy = height / 2;
  const rx = Math.min(290, width * 0.38);
  const ry = Math.min(130, height * 0.34);
  ordered.forEach((state, idx) => {
    const angle = Math.PI + (idx / ordered.length) * Math.PI * 2;
    positions[state] = {
      x: Math.round(cx + rx * Math.cos(angle)),
      y: Math.round(cy + ry * Math.sin(angle)),
    };
  });
  return positions;
}

export function getStatusMeta(status: SimulationStatus): {
  label: string;
  tone: 'neutral' | 'active' | 'success' | 'error' | 'warning';
} {
  switch (status) {
    case 'ready':
      return { label: 'Ready', tone: 'neutral' };
    case 'running':
      return { label: 'Running', tone: 'active' };
    case 'paused':
      return { label: 'Paused', tone: 'warning' };
    case 'accepted':
      return { label: 'Accepted', tone: 'success' };
    case 'rejected':
      return { label: 'Rejected', tone: 'error' };
    case 'halted':
      return { label: 'Halted', tone: 'success' };
    case 'no_rule':
      return { label: 'No Rule', tone: 'error' };
    case 'step_limit':
      return { label: 'Step Limit', tone: 'warning' };
  }
}

export function validateMachineJson(raw: unknown): {
  machine: MachineDefinition | null;
  error: string | null;
} {
  if (!raw || typeof raw !== 'object') {
    return { machine: null, error: 'JSON must be a single machine definition object.' };
  }
  const obj = raw as Partial<MachineDefinition>;
  if (!obj.name || typeof obj.name !== 'string' || !obj.name.trim()) {
    return { machine: null, error: 'Machine is missing a valid "name" string.' };
  }
  if (!Array.isArray(obj.states) || obj.states.length === 0) {
    return { machine: null, error: 'Machine must define a non-empty "states" array.' };
  }
  if (!Array.isArray(obj.alphabet) || obj.alphabet.length === 0) {
    return { machine: null, error: 'Machine must define a non-empty "alphabet" array.' };
  }
  if (typeof obj.blankSymbol !== 'string' || obj.blankSymbol.length !== 1) {
    return { machine: null, error: '"blankSymbol" must be a single character.' };
  }
  if (typeof obj.startState !== 'string' || !obj.states.includes(obj.startState)) {
    return { machine: null, error: '"startState" must be listed in "states".' };
  }
  const transitions: Record<string, TransitionRule> = {};
  if (obj.transitions && typeof obj.transitions === 'object') {
    for (const [k, v] of Object.entries(obj.transitions)) {
      if (
        v &&
        typeof v === 'object' &&
        typeof v.write === 'string' &&
        (v.move === 'L' || v.move === 'R' || v.move === 'S') &&
        typeof v.nextState === 'string'
      ) {
        transitions[k] = { write: v.write, move: v.move, nextState: v.nextState };
      }
    }
  }

  const alphabet = Array.from(new Set([...obj.alphabet.map(String), obj.blankSymbol]));
  const acceptStates = Array.isArray(obj.acceptStates)
    ? obj.acceptStates.filter((s) => obj.states!.includes(s))
    : [];
  const rejectStates = Array.isArray(obj.rejectStates)
    ? obj.rejectStates.filter((s) => obj.states!.includes(s))
    : [];

  const machine: MachineDefinition = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: obj.name.trim(),
    shortLabel:
      typeof obj.shortLabel === 'string' && obj.shortLabel.trim()
        ? obj.shortLabel.trim()
        : obj.name.trim().slice(0, 18),
    description:
      typeof obj.description === 'string'
        ? obj.description.trim()
        : 'Imported custom Turing machine.',
    category: 'custom',
    complexityNote: typeof obj.complexityNote === 'string' ? obj.complexityNote : undefined,
    states: Array.from(new Set(obj.states.map(String))),
    alphabet,
    blankSymbol: obj.blankSymbol,
    startState: obj.startState,
    acceptStates,
    rejectStates,
    transitions,
    sampleInputs: Array.isArray(obj.sampleInputs)
      ? obj.sampleInputs
          .filter((s) => s && typeof s.value === 'string')
          .map((s) => ({
            label: typeof s.label === 'string' ? s.label : s.value || 'Empty',
            value: s.value,
            headStart: typeof s.headStart === 'number' ? s.headStart : 0,
            expectedNote: typeof s.expectedNote === 'string' ? s.expectedNote : undefined,
          }))
      : [],
    defaultInput: typeof obj.defaultInput === 'string' ? obj.defaultInput : '',
    defaultHead: typeof obj.defaultHead === 'number' ? obj.defaultHead : 0,
    nodePositions: obj.nodePositions,
    updatedAt: Date.now(),
  };

  return { machine, error: null };
}
