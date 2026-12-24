export type MoveDirection = 'L' | 'R' | 'S';

export type SimulationStatus =
  | 'ready'
  | 'running'
  | 'paused'
  | 'accepted'
  | 'rejected'
  | 'halted'
  | 'no_rule'
  | 'step_limit';

export type StateRole = 'start' | 'accept' | 'reject' | 'normal';

export interface NodePosition {
  x: number;
  y: number;
}

export interface TransitionRule {
  write: string;
  move: MoveDirection;
  nextState: string;
}

export interface SampleInput {
  label: string;
  value: string;
  headStart?: number;
  expectedNote?: string;
}

export interface MachineDefinition {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  category: 'preset' | 'custom';
  complexityNote?: string;
  states: string[];
  alphabet: string[];
  blankSymbol: string;
  startState: string;
  acceptStates: string[];
  rejectStates: string[];
  /** Key format: `${state}::${readSymbol}` */
  transitions: Record<string, TransitionRule>;
  sampleInputs: SampleInput[];
  defaultInput: string;
  defaultHead?: number;
  nodePositions?: Record<string, NodePosition>;
  updatedAt: number;
}

/** Sparse map from integer index string (e.g. "-2", "0", "4") to symbol */
export type SparseTape = Record<string, string>;

export interface FiredTransition {
  fromState: string;
  readSymbol: string;
  writeSymbol: string;
  move: MoveDirection;
  nextState: string;
  headBefore: number;
  headAfter: number;
}

export interface ExecutionSnapshot {
  step: number;
  state: string;
  head: number;
  tape: SparseTape;
  status: SimulationStatus;
  lastTransition: FiredTransition | null;
  missingRule: { state: string; readSymbol: string } | null;
}

export type AppView = 'simulator' | 'presets' | 'trace' | 'reference';
