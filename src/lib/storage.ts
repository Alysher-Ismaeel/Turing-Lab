import { MachineDefinition, NodePosition } from '../types/turing';

const STORAGE_KEYS = {
  customMachines: 'turing-lab:custom-machines:v1',
  presetPositions: 'turing-lab:preset-positions:v1',
  activeMachineId: 'turing-lab:active-machine:v1',
  preferences: 'turing-lab:prefs:v1',
};

export interface LabPreferences {
  speedMs: number;
  stepLimit: number;
}

const DEFAULT_PREFS: LabPreferences = {
  speedMs: 320,
  stepLimit: 1000,
};

export function loadCustomMachines(): MachineDefinition[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.customMachines);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomMachines(machines: MachineDefinition[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.customMachines, JSON.stringify(machines));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadPresetPositions(): Record<string, Record<string, NodePosition>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.presetPositions);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function savePresetPositions(
  positions: Record<string, Record<string, NodePosition>>,
): void {
  try {
    localStorage.setItem(STORAGE_KEYS.presetPositions, JSON.stringify(positions));
  } catch {
    // Ignore quota errors
  }
}

export function loadActiveMachineId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.activeMachineId);
  } catch {
    return null;
  }
}

export function saveActiveMachineId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.activeMachineId, id);
  } catch {
    // Ignore quota errors
  }
}

export function loadPreferences(): LabPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.preferences);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      speedMs:
        typeof parsed.speedMs === 'number' && parsed.speedMs >= 20 && parsed.speedMs <= 1500
          ? parsed.speedMs
          : DEFAULT_PREFS.speedMs,
      stepLimit:
        typeof parsed.stepLimit === 'number' && parsed.stepLimit >= 10 && parsed.stepLimit <= 10000
          ? parsed.stepLimit
          : DEFAULT_PREFS.stepLimit,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: LabPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEYS.preferences, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}
