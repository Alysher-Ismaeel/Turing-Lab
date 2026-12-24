import { AppView } from '../types/turing';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onNewMachine: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'simulator', label: 'Simulator' },
  { id: 'presets', label: 'Presets' },
  { id: 'trace', label: 'Trace' },
  { id: 'reference', label: 'Reference' },
];

export function TopBar({ activeView, onSelectView, onNewMachine }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectView('simulator')}
          className="text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 rounded-sm"
        >
          Turing Lab
        </button>

        <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:text-blue-600 ${
                  isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewMachine}
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 active:bg-blue-800 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            New Machine
          </button>
        </div>
      </div>
    </header>
  );
}
