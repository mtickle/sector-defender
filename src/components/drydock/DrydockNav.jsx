export function DrydockNav({ links, onSelect }) {
  return (
    <nav
      aria-label="Drydock sections"
      className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 overflow-hidden border-y border-slate-800/90 py-1.5 font-mono text-[11px] font-bold tracking-wider text-slate-400 sm:text-xs"
    >
      {links.map((item, idx) => (
        <div key={item.id} className="flex items-center gap-2">
          {idx > 0 && <span className="text-slate-700">•</span>}
          <button
            type="button"
            onClick={() => onSelect(item.ref)}
            className={`inline-flex shrink-0 items-center gap-1.5 py-0.5 transition ${item.hoverClass}`}
          >
            <span>{item.label}</span>
            {item.available && (
              <span
                aria-label={`${item.label} upgrades available`}
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.dotClass}`}
              />
            )}
          </button>
        </div>
      ))}
    </nav>
  );
}
