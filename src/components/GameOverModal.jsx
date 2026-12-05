function formatCompact(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  if (abs < 10_000) return Math.round(num).toLocaleString();

  const units = [
    { threshold: 1e12, suffix: "T" },
    { threshold: 1e9, suffix: "B" },
    { threshold: 1e6, suffix: "M" },
    { threshold: 1e3, suffix: "K" },
  ];

  for (const { threshold, suffix } of units) {
    if (abs >= threshold) {
      const scaled = num / threshold;
      const decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
      return `${Number(scaled.toFixed(decimals))}${suffix}`;
    }
  }
  return Math.round(num).toLocaleString();
}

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
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-slate-800 bg-slate-950/85 p-3.5 font-mono tabular-nums">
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
              PRESTIGE LEVEL
            </div>
            <div className="mt-0.5 text-xs font-bold text-purple-300">
              PRESTIGE {meta?.prestigeCount || 0}
            </div>
          </div>

          <div>
            <div className="text-[9px] tracking-wider text-slate-400">
              GEM BANK
            </div>
            <div className="mt-0.5 text-xs font-bold text-fuchsia-400">
              {formatCompact(meta?.gems || 0)} GEMS
            </div>
          </div>

          <div>
            <div className="text-[9px] tracking-wider text-slate-400">
              ROUND SCORE
            </div>
            <div className="mt-0.5 text-xs font-bold text-cyan-300">
              {formatCompact(postMortem.score)}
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
              TRIAGE / ACCURACY
            </div>
            <div className="mt-0.5 text-xs font-bold text-amber-300">
              {postMortem.triageRatio}%{" "}
              <span className="text-slate-500">•</span>{" "}
              <span className="text-sky-300">{postMortem.accuracy}%</span>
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
              ? `PRESTIGE TO ROUND 1 (+${formatCompact(pendingCores)} CORES)`
              : `PRESTIGE LOCKED (NEED 5 CORES • ${pendingCores}/5)`}
          </button>
        </div>
      </div>
    </div>
  );
}
