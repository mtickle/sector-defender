export function PostMortemModal({
  postMortem,
  gems,
  onRetryRound,
  onPrestige,
}) {
  if (!postMortem) return null;

  const stats = [
    {
      label: "ROUND REACHED",
      value: `ROUND ${postMortem.round}`,
      color: "text-indigo-300",
    },
    {
      label: "GEM BANK",
      value: `${gems.toLocaleString()} GEMS`,
      color: "text-fuchsia-400",
    },
    {
      label: "ROUND SCORE",
      value: postMortem.score.toLocaleString(),
      color: "text-cyan-300",
    },
    {
      label: "TARGETS CLEARED",
      value: postMortem.kills,
      color: "text-slate-200",
    },
    {
      label: "TRIAGE EFFICIENCY",
      value: `${postMortem.triageRatio}%`,
      color: "text-amber-300",
    },
    {
      label: "ACCURACY",
      value: `${postMortem.accuracy}%`,
      color: "text-sky-300",
    },
  ];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-rose-500/50 bg-slate-900/95 p-5 text-center shadow-2xl">
        <div className="font-mono text-xs tracking-[0.25em] text-rose-400">
          CORE BREACH DETECTED
        </div>
        <h2 className="font-display mt-1 text-2xl font-black text-white">
          SECTOR LOST
        </h2>

        <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-left font-mono text-xs tabular-nums">
          {stats.map(({ label, value, color }) => (
            <div key={label}>
              <div className="text-[10px] text-slate-400">{label}</div>
              <div className={`font-bold ${color}`}>{value}</div>
            </div>
          ))}
        </div>

        <div className="mt-5 space-y-2">
          <button
            onClick={onRetryRound}
            className="font-display w-full rounded-xl bg-cyan-500 py-3 text-sm font-extrabold tracking-widest text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:bg-cyan-400 active:scale-[0.98]"
          >
            RETRY ROUND {postMortem.round}
          </button>

          {postMortem.pendingCores >= 5 && (
            <button
              onClick={onPrestige}
              className="font-display w-full rounded-xl border border-amber-400/70 bg-amber-950/70 py-2.5 text-xs font-extrabold tracking-widest text-amber-300 transition hover:bg-amber-900/70 active:scale-[0.98]"
            >
              PRESTIGE TO ROUND 1 (+{postMortem.pendingCores} CORES)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
