export function GameOverModal({ postMortem, meta, onRetry, onPrestige }) {
  const pendingCores = postMortem?.pendingCores || 0;
  const canPrestige = pendingCores >= 5;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl border border-rose-500/45 bg-slate-900/95 p-5 shadow-2xl">
        {/* Header */}
        <div className="text-center">
          <div className="font-mono text-[10px] font-bold tracking-[0.28em] text-rose-400">
            CORE BREACH DETECTED
          </div>
          <h2 className="font-display mt-1 text-2xl font-black tracking-wide text-white">
            SECTOR LOST
          </h2>
        </div>

        {/* Post-Mortem Telemetry Grid */}
        <div className="mt-4 grid grid-cols-2 gap-y-3 gap-x-4 rounded-xl border border-slate-800 bg-slate-950/85 p-3.5 font-mono tabular-nums">
          <div>
            <div className="text-[9px] tracking-wider text-slate-400">
              ROUND REACHED
            </div>
            <div className="mt-0.5 text-xs font-bold text-indigo-300">
              ROUND {postMortem.round}
            </div>
          </div>

          <div>
            <div className="text-[9px] tracking-wider text-slate-400">
              GEM BANK
            </div>
            <div className="mt-0.5 text-xs font-bold text-fuchsia-400">
              {(meta?.gems || 0).toLocaleString()} GEMS
            </div>
          </div>

          <div>
            <div className="text-[9px] tracking-wider text-slate-400">
              ROUND SCORE
            </div>
            <div className="mt-0.5 text-xs font-bold text-cyan-300">
              {postMortem.score.toLocaleString()}
            </div>
          </div>

          <div>
            <div className="text-[9px] tracking-wider text-slate-400">
              TARGETS CLEARED
            </div>
            <div className="mt-0.5 text-xs font-bold text-slate-200">
              {postMortem.kills.toLocaleString()}
            </div>
          </div>

          <div>
            <div className="text-[9px] tracking-wider text-slate-400">
              TRIAGE EFFICIENCY
            </div>
            <div className="mt-0.5 text-xs font-bold text-amber-300">
              {postMortem.triageRatio}%
            </div>
          </div>

          <div>
            <div className="text-[9px] tracking-wider text-slate-400">
              ACCURACY
            </div>
            <div className="mt-0.5 text-xs font-bold text-sky-300">
              {postMortem.accuracy}%
            </div>
          </div>
        </div>

        {/* Recovery & Prestige Actions */}
        <div className="mt-4 space-y-2.5 font-mono">
          <button
            onClick={onRetry}
            className="font-display w-full rounded-xl bg-cyan-400 py-3 text-sm font-black tracking-widest text-slate-950 shadow-lg shadow-cyan-400/25 transition hover:bg-cyan-300 active:scale-[0.98]"
          >
            RETRY ROUND {postMortem.round}
          </button>

          <button
            disabled={!canPrestige}
            onClick={onPrestige}
            className={`w-full rounded-xl border py-2.5 text-xs font-bold tracking-wider transition ${
              canPrestige
                ? "border-amber-400/60 bg-amber-950/60 text-amber-300 hover:bg-amber-900/60 active:scale-[0.98]"
                : "border-slate-800 bg-slate-950/60 text-slate-500"
            }`}
          >
            {canPrestige
              ? `PRESTIGE TO ROUND 1 (+${pendingCores.toLocaleString()} CORES)`
              : `PRESTIGE LOCKED (NEED 5 CORES • ${pendingCores}/5)`}
          </button>
        </div>
      </div>
    </div>
  );
}
