# Turing Lab

An interactive single-tape deterministic Turing machine simulator with a visual infinite tape, step-by-step reversible execution controls, a live transition table, and a draggable state diagram graph.

Built for computer science students, educators, and engineers exploring computability and automata theory directly in the browser—with no backend or account required.

---

## Features

- **Interactive Infinite Tape**
  - Sparse-map tape representation supports unbounded traversal into both negative and positive indices.
  - Smooth GPU-composited sliding animation under a centered read/write head housing that reflects the current state and halting status.
  - Click any cell to edit its symbol via a non-clipping inline editor, type a custom input string with alphabet validation, adjust the initial head position, or pan left and right across the tape.

- **Step-by-Step Reversible Execution**
  - Play / Pause, Step Forward, Step Back (full history undo), Reset, and Run to Halt.
  - Configurable execution speed (`20 ms` to `1,200 ms` per step) and safety step limit (`100` to `5,000` steps) to guard against non-halting machines.
  - Live readout ribbon displaying execution status, active state, head position, step count, symbol under head, upcoming transition rule, and computed tape output upon halting.

- **Synchronized Transition Table & State Graph**
  - Single source of truth: editing a rule, state, or symbol in either view updates the other immediately.
  - **Transition Table:** Live row and column crosshair highlighting the active `(state, read)` lookup, inline toggles for start (`S`), accept (`A`), and reject (`R`) roles, missing-rule error highlighting, and one-click rule editing buttons.
  - **State Graph:** Interactive inline SVG diagram with bundled curved edges, outward-oriented self-loops, animated upcoming-edge indicator, sub-rule highlighting inside multi-rule edge labels, pointer node dragging, pan/zoom, fit-to-view, and automatic layout.

- **Execution Trace & Time-Travel Scrubbing**
  - Full step log capturing state, head index, applied transition, tape window snapshot, and outcome.
  - Summary metrics strip (transitions, states visited, head range, symbols changed) and one-click **Copy CSV** export.
  - Click any historical step to jump the simulator directly to that exact configuration.

- **Built-in Presets, Custom Machines & Local Persistence**
  - Six mathematically verified classic computer science presets with mini topology preview diagrams.
  - Create custom machines from scratch, duplicate or modify any preset (with one-click **Save copy** or **Revert**), and import/export definitions as JSON.
  - Custom machines, graph node positions, active machine selection, playback speed, and step limit persist automatically in `localStorage`.

---

## Built-in Presets

| Machine | Formula | Description | Sample Inputs |
| --- | --- | --- | --- |
| **Binary Incrementer** | `n → n + 1` | Adds 1 to an unsigned binary integer, propagates carries, and rewinds to the start. | `1011` → `1100`, `1111` → `10000`, `0` → `1` |
| **Unary Addition** | `1ᵃ + 1ᵇ` | Computes the sum of two unary numbers separated by `+`. | `111+11` → `11111`, `1+1` → `11` |
| **Binary Palindrome** | `w = wᴿ` | Decides whether a binary string reads identically forward and backward. | `101101` (accept), `10100` (reject), `1001` (accept) |
| **0ⁿ1ⁿ Recognizer** | `L = {0ⁿ1ⁿ}` | Non-regular language decider pairing leading `0`s (`X`) with trailing `1`s (`Y`). | `0011` (accept), `001` (reject), `0101` (reject) |
| **Busy Beaver (3-State)** | `BB(3)` | Tibor Radó's maximal 3-state, 2-symbol machine starting on a blank `0` tape. | `0` → `111111` (6 ones in 14 steps) |
| **Binary Inverter** | `1’s Complement` | Flips every `0 ↔ 1` across the input word and rewinds the head. | `1011001` → `0100110`, `111000` → `000111` |

---

## Keyboard Shortcuts

Available whenever the **Simulator** view is active and no text input is focused:

| Key | Action |
| --- | --- |
| `Space` | Play or pause continuous execution |
| `→` (Right Arrow) | Step forward one transition |
| `←` (Left Arrow) | Step backward (undo) |
| `R` | Reset tape, head, and state to step `0` |

---

## Getting Started

### Prerequisites

- **Node.js** 18+ (20+ recommended)
- **npm** (or a compatible package manager)

### Installation & Local Development

```bash
# Clone the repository
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>

# Install dependencies
npm install

# Start the development server (http://localhost:3000)
npm run dev
```

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite dev server on port `3000` |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Serves the production build locally for verification |
| `npm run clean` | Removes build artifacts (`dist/` and `server.js`) |

---

## JSON Import / Export Format

Custom machines can be exported and imported from the **Presets** view as `.json` files. Transition keys use the format `<state>::<readSymbol>`, and `move` must be `"L"`, `"R"`, or `"S"`.

```json
{
  "name": "Even Parity Checker",
  "shortLabel": "#1 mod 2",
  "description": "Accepts binary strings containing an even number of 1s.",
  "states": ["even", "odd", "accept", "reject"],
  "alphabet": ["0", "1", "_"],
  "blankSymbol": "_",
  "startState": "even",
  "acceptStates": ["accept"],
  "rejectStates": ["reject"],
  "defaultInput": "101101",
  "defaultHead": 0,
  "sampleInputs": [
    { "label": "101101", "value": "101101", "expectedNote": "Accepts (4 ones)" },
    { "label": "10101", "value": "10101", "expectedNote": "Rejects (3 ones)" }
  ],
  "transitions": {
    "even::0": { "write": "0", "move": "R", "nextState": "even" },
    "even::1": { "write": "1", "move": "R", "nextState": "odd" },
    "even::_": { "write": "_", "move": "S", "nextState": "accept" },
    "odd::0": { "write": "0", "move": "R", "nextState": "odd" },
    "odd::1": { "write": "1", "move": "R", "nextState": "even" },
    "odd::_": { "write": "_", "move": "S", "nextState": "reject" }
  }
}
```

Imported files are strictly validated against required fields (`name`, `states`, `alphabet`, single-character `blankSymbol`, and `startState`).

---

## Project Structure

```text
├── index.html                  # App entry point, fonts, and metadata
├── vite.config.ts              # Vite + React + Tailwind v4 configuration
├── tsconfig.json               # TypeScript compiler configuration
└── src/
    ├── main.tsx                # React root mount
    ├── index.css               # Theme tokens, scrollbars, and motion rules
    ├── App.tsx                 # Top-level state orchestration and view routing
    ├── types/
    │   └── turing.ts           # Core TypeScript types and interfaces
    ├── lib/
    │   ├── engine.ts           # Pure simulation engine, auto-layout, JSON validation
    │   ├── presets.ts          # Six classic CS preset machine definitions
    │   └── storage.ts          # Browser localStorage persistence helpers
    └── components/
        ├── TopBar.tsx          # Single-row navigation header
        ├── TapeStage.tsx       # Animated infinite tape, head reticle, cell editor
        ├── PlaybackDeck.tsx    # Transport controls, speed slider, live readout ribbon
        ├── TransitionTable.tsx # Crosshair matrix and tactile inline rule editor
        ├── StateGraph.tsx      # Draggable SVG state diagram with edge bundling
        ├── PresetsView.tsx     # Preset & custom machine library with mini previews
        ├── TraceView.tsx       # Execution history table, summary metrics, CSV copy
        ├── ReferenceView.tsx   # Formal 7-tuple notation, node legend, shortcuts
        └── MachineModal.tsx    # Create / edit custom machine definition dialog
```

---

## Tech Stack

- **UI Framework:** React 19 + TypeScript
- **Build Tool:** Vite 8
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide React
- **Typography:** Plus Jakarta Sans & IBM Plex Mono (tabular numerals)
- **Persistence:** Client-side `localStorage` (zero server dependency)

---

## Architecture Notes

- **Sparse Tape Storage:** Cells are stored as `Record<string, string>` keyed by signed integer index, deleting entries when reset to the blank symbol. This allows genuinely unbounded left/right movement with lightweight snapshots for instant undo/scrubbing.
- **Deterministic Pure Engine:** `stepMachine` and `runToHalt` in `src/lib/engine.ts` are pure functions with no DOM or React dependencies, making the simulation logic straightforward to test independently (for example, via `npx tsx`).
- **Reduced Motion Support:** Tape translation, cell write pulses, and animated edge dashes automatically respect `prefers-reduced-motion: reduce`.

---

## Contributing

Contributions are welcome. Feel free to open an issue or submit a pull request for additional classic presets, accessibility refinements, or new visualization tools.

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/your-feature`)
3. Run `npm run lint && npm run build` to verify TypeScript and bundle integrity
4. Commit your changes and open a pull request

---

## License

No license file is currently included in this repository. Add a `LICENSE` file (for example, MIT or Apache-2.0) before publishing if you want to specify reuse terms.
