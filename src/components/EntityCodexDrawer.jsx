import { useState } from "react";

const ENTITY_CATALOG = [
  {
    kind: "ASTEROID",
    name: "Scrap / Rock",
    color: "#94a3b8",
    role: "Splits 2→1→0",
  },
  { kind: "COMET", name: "Ice Comet", color: "#38bdf8", role: "Fast rusher" },
  { kind: "MINE", name: "EMP Mine", color: "#c084fc", role: "AoE chain blast" },
  {
    kind: "PIRATE",
    name: "Pirate Raider",
    color: "#f43f5e",
    role: "Orbits & fires",
  },
  {
    kind: "SALVAGE",
    name: "Salvage Pod",
    color: "#fbbf24",
    role: "Bonus CR + heal",
  },
  {
    kind: "MIRV_CARRIER",
    name: "MIRV Pod",
    color: "#10b981",
    role: "Ejects micro-darts",
  },
  {
    kind: "DART",
    name: "Micro-Dart",
    color: "#fde047",
    role: "High-speed warhead",
  },
  {
    kind: "DREADNOUGHT",
    name: "Dreadnought",
    color: "#fb923c",
    role: "Janky Sector Boss",
  },
];

function EntityGlyph({ kind, color }) {
  return (
    <svg viewBox="-16 -16 32 32" className="h-6 w-6 shrink-0 overflow-visible">
      <g
        fill={`${color}33`}
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      >
        {kind === "ASTEROID" && (
          <polygon points="11,-3 6,-11 -5,-10 -12,-2 -9,9 2,12 10,6" />
        )}
        {kind === "COMET" && <polygon points="12,0 -10,-8 -5,0 -10,8" />}
        {kind === "MINE" && (
          <>
            <circle cx="0" cy="0" r="7" />
            <path d="M0,-12 V12 M-12,0 H12 M-8.5,-8.5 L8.5,8.5 M-8.5,8.5 L8.5,-8.5" />
          </>
        )}
        {kind === "PIRATE" && <polygon points="12,0 -9,-10 -5,0 -9,10" />}
        {kind === "SALVAGE" && (
          <rect x="-9" y="-6" width="18" height="12" rx="2" />
        )}
        {kind === "MIRV_CARRIER" && (
          <polygon points="12,0 5,-9 -5,-9 -12,0 -5,9 5,9" />
        )}
        {kind === "DART" && <polygon points="13,0 -11,-4.5 -6,0 -11,4.5" />}
        {kind === "DREADNOUGHT" && (
          <polygon points="13,0 4,-11 -10,-9 -6,0 -10,9 4,11" />
        )}
      </g>
    </svg>
  );
}

export function EntityCodexSection({ killsByKind = {} }) {
  const totalDestroyed = Object.values(killsByKind).reduce(
    (sum, n) => sum + (Number(n) || 0),
    0
  );

  return (
    <div className="rounded-xl border border-cyan-500/25 bg-slate-950/80 p-2.5">
      <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-1.5 text-[10px]">
        <span className="font-bold tracking-wider text-cyan-300">
          THREAT SILHOUETTES ({totalDestroyed})
        </span>
        <span className="text-slate-400">DESTROYED</span>
      </div>

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {ENTITY_CATALOG.map(({ kind, name, color, role }) => {
          const count = killsByKind?.[kind] || 0;
          return (
            <div
              key={kind}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-900/60 px-2 py-1"
            >
              <div className="flex min-w-0 items-center gap-2">
                <EntityGlyph kind={kind} color={color} />
                <div className="truncate">
                  <div className="truncate text-[11px] font-bold text-slate-200">
                    {name}
                  </div>
                  <div className="truncate text-[9px] text-slate-400">
                    {role}
                  </div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-extrabold tabular-nums ${
                  count > 0 ? "bg-slate-800 text-emerald-300" : "text-slate-500"
                }`}
              >
                {count}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EntityCodexDrawer({ killsByKind = {} }) {
  const [open, setOpen] = useState(false);
  const totalDestroyed = Object.values(killsByKind).reduce(
    (sum, n) => sum + (Number(n) || 0),
    0
  );

  return (
    <aside className="fixed top-1/2 right-2.5 z-20 flex -translate-y-1/2 items-center font-mono">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="Toggle Entity Codex & Kill Counts"
        className="flex flex-col items-center gap-1 rounded-l-xl border border-r-0 border-cyan-500/35 bg-slate-950/85 px-2 py-3 text-[10px] font-bold tracking-widest text-cyan-300 shadow-lg backdrop-blur-md transition hover:bg-slate-900"
      >
        <span>{open ? "▶" : "◀"}</span>
        <span className="[writing-mode:vertical-rl] rotate-180">
          CODEX ({totalDestroyed})
        </span>
      </button>

      {open && (
        <div className="w-60 rounded-r-xl rounded-bl-xl border border-cyan-500/35 bg-slate-950/90 p-2.5 shadow-2xl backdrop-blur-md">
          <EntityCodexSection killsByKind={killsByKind} />
        </div>
      )}
    </aside>
  );
}
