export function ReferenceView() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-10">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Reference Guide
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Concise notation and controls for deterministic single-tape Turing machines in Turing Lab.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          01. Formal 7-Tuple Definition
        </h2>
        <p className="text-sm leading-relaxed text-slate-600">
          A deterministic Turing machine is defined as{' '}
          <span className="font-mono text-slate-900">
            M = (Q, Σ, Γ, δ, q₀, qₐ, qᵣ)
          </span>
          . Every preset and custom machine in this lab maps directly to these components.
        </p>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="w-28 px-4 py-3 font-mono font-semibold text-blue-700">Q</td>
                <td className="px-4 py-3 text-slate-700">
                  Finite set of control states (rows in the Transition Table and nodes in the State Graph).
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold text-blue-700">Γ</td>
                <td className="px-4 py-3 text-slate-700">
                  Tape alphabet including the blank symbol (rendered visually as{' '}
                  <span className="font-mono">␣</span> when stored as{' '}
                  <span className="font-mono">_</span> or space).
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold text-blue-700">δ</td>
                <td className="px-4 py-3 text-slate-700">
                  Transition function mapping <span className="font-mono">(state, read)</span> to{' '}
                  <span className="font-mono">(write, move, nextState)</span>.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold text-blue-700">q₀</td>
                <td className="px-4 py-3 text-slate-700">
                  Start state, indicated by <span className="font-semibold">S</span> in the table and an incoming arrow in the graph.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold text-blue-700">qₐ / qᵣ</td>
                <td className="px-4 py-3 text-slate-700">
                  Accept states (<span className="font-semibold text-emerald-700">A</span>, double ring) and Reject states (
                  <span className="font-semibold text-rose-700">R</span>, dashed ring). Entering either halts immediately.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          02. Head Movement & Halting Semantics
        </h2>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 border-t border-slate-200 pt-4">
          <div>
            <div className="font-mono text-sm font-semibold text-slate-900">L — Move Left</div>
            <p className="mt-1 text-sm text-slate-600">
              Decrements the tape head index by 1. The tape extends infinitely into negative indices filled with blanks.
            </p>
          </div>
          <div>
            <div className="font-mono text-sm font-semibold text-slate-900">R — Move Right</div>
            <p className="mt-1 text-sm text-slate-600">
              Increments the tape head index by 1, allocating new blank cells dynamically as the head advances.
            </p>
          </div>
          <div>
            <div className="font-mono text-sm font-semibold text-slate-900">S — Stay</div>
            <p className="mt-1 text-sm text-slate-600">
              Keeps the head on the current cell after writing the new symbol—commonly used when transitioning to Halt.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          03. Keyboard Shortcuts
        </h2>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="w-40 px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">Space</td>
                <td className="px-4 py-2.5 text-slate-700">Play or pause continuous execution</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">→ (Right Arrow)</td>
                <td className="px-4 py-2.5 text-slate-700">Execute a single transition forward</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">← (Left Arrow)</td>
                <td className="px-4 py-2.5 text-slate-700">Undo the previous transition (step back)</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">R</td>
                <td className="px-4 py-2.5 text-slate-700">Reset tape, head, and state to step 0</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2 border-t border-slate-200 pt-5">
        <h2 className="text-base font-semibold text-slate-900">
          04. Local Storage & Portability
        </h2>
        <p className="text-sm leading-relaxed text-slate-600">
          Custom machines, edited node positions, playback speed, and safety step limits are saved automatically in your browser’s local storage. Use the Presets view to export any machine as a JSON file or import a saved definition on another computer.
        </p>
      </section>
    </div>
  );
}
