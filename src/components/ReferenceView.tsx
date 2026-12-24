export function ReferenceView() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-10">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Reference Guide
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Formal notation, state diagram symbols, and keyboard shortcuts for Turing Lab.
        </p>
      </div>

      {/* Visual State Notation Legend matching the simulator graph */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          01. State Diagram Notation
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            {
              title: 'Start State',
              desc: 'Incoming arrow marks q₀',
              svg: (
                <svg viewBox="0 0 110 60" className="h-14 w-full" aria-hidden="true">
                  <line x1="12" y1="30" x2="34" y2="30" stroke="#334155" strokeWidth="1.75" />
                  <polygon points="34,26 41,30 34,34" fill="#334155" />
                  <circle cx="64" cy="30" r="20" fill="#ffffff" stroke="#64748b" strokeWidth="1.5" />
                  <text x="64" y="34" textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#0f172a">q0</text>
                </svg>
              ),
            },
            {
              title: 'Active State',
              desc: 'Cobalt highlight during run',
              svg: (
                <svg viewBox="0 0 110 60" className="h-14 w-full" aria-hidden="true">
                  <circle cx="55" cy="30" r="24" fill="none" stroke="#2563eb" strokeOpacity="0.18" strokeWidth="5" />
                  <circle cx="55" cy="30" r="20" fill="#eff6ff" stroke="#2563eb" strokeWidth="2.4" />
                  <text x="55" y="34" textAnchor="middle" fontSize="11" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#1e3a8a">q1</text>
                </svg>
              ),
            },
            {
              title: 'Accept State',
              desc: 'Double ring halts as Accepted',
              svg: (
                <svg viewBox="0 0 110 60" className="h-14 w-full" aria-hidden="true">
                  <circle cx="55" cy="30" r="20" fill="#ecfdf5" stroke="#059669" strokeWidth="1.8" />
                  <circle cx="55" cy="30" r="15.5" fill="none" stroke="#059669" strokeWidth="1.2" />
                  <text x="55" y="34" textAnchor="middle" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fill="#065f46">done</text>
                </svg>
              ),
            },
            {
              title: 'Reject State',
              desc: 'Dashed ring halts as Rejected',
              svg: (
                <svg viewBox="0 0 110 60" className="h-14 w-full" aria-hidden="true">
                  <circle cx="55" cy="30" r="20" fill="#fff1f2" stroke="#e11d48" strokeWidth="1.8" />
                  <circle cx="55" cy="30" r="15.5" fill="none" stroke="#e11d48" strokeWidth="1.1" strokeDasharray="3 2.5" />
                  <text x="55" y="34" textAnchor="middle" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fill="#9f1239">rej</text>
                </svg>
              ),
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 bg-white p-4 text-center"
            >
              <div className="graph-grid rounded-lg py-1">{item.svg}</div>
              <div className="mt-2.5 text-sm font-semibold text-slate-900">{item.title}</div>
              <div className="mt-0.5 text-xs text-slate-500">{item.desc}</div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            02. Formal 7-Tuple Definition
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Each machine models{' '}
            <span className="font-mono text-slate-900">
              M = (Q, Σ, Γ, δ, q₀, qₐ, qᵣ)
            </span>
            .
          </p>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="w-20 px-4 py-2.5 font-mono font-semibold text-blue-700">Q</td>
                  <td className="px-4 py-2.5 text-slate-700">Finite set of control states</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono font-semibold text-blue-700">Γ</td>
                  <td className="px-4 py-2.5 text-slate-700">
                    Tape alphabet including blank (<span className="font-mono">␣</span>)
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono font-semibold text-blue-700">δ</td>
                  <td className="px-4 py-2.5 text-slate-700">
                    Maps <span className="font-mono">(state, read) → (write, move, next)</span>
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono font-semibold text-blue-700">q₀</td>
                  <td className="px-4 py-2.5 text-slate-700">Initial state marked S</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono font-semibold text-blue-700">qₐ / qᵣ</td>
                  <td className="px-4 py-2.5 text-slate-700">Accept (A) and reject (R) halting states</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            03. Keyboard Shortcuts
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Available whenever the Simulator view is active and no input field is focused.
          </p>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="w-28 px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">
                    Space
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">Play or pause execution</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">
                    → Arrow
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">Step forward one transition</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">
                    ← Arrow
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">Step backward (undo)</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">
                    R
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">Reset tape and head to step 0</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 sm:grid-cols-3">
        <div>
          <div className="font-mono text-sm font-semibold text-slate-900">L — Move Left</div>
          <p className="mt-1 text-sm text-slate-600">
            Decrements the head index by 1. The tape expands dynamically into negative indices filled with blanks.
          </p>
        </div>
        <div>
          <div className="font-mono text-sm font-semibold text-slate-900">R — Move Right</div>
          <p className="mt-1 text-sm text-slate-600">
            Increments the head index by 1, creating blank cells on demand as the computation extends.
          </p>
        </div>
        <div>
          <div className="font-mono text-sm font-semibold text-slate-900">S — Stay</div>
          <p className="mt-1 text-sm text-slate-600">
            Writes the output symbol without moving the head—typically used when entering a halting state.
          </p>
        </div>
      </section>
    </div>
  );
}
