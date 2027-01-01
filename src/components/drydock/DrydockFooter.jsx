import { formatCompact } from "../../utils/formatters";

export function DrydockFooter({
  isLossMode,
  activeRound,
  pendingCores,
  recommendedUpgrade,
  onPrestige,
  onNextRound,
  onRetry,
  onNewGame,
  onClose,
}) {
  const canPrestige = pendingCores >= 5;

  return (
    <div className="mt-3 space-y-2 border-t border-slate-800 pt-3 font-mono">
      {isLossMode ? (
        <>
          <button
            type="button"
            onClick={onRetry}
            className="w-full rounded-xl border border-cyan-900/90 bg-cyan-500/25 py-2 text-sm font-bold tracking-wider text-cyan-200 transition hover:bg-cyan-500/35 active:scale-[0.98]"
          >
            RETRY ROUND {activeRound}
          </button>

          <div className="grid grid-cols-2 gap-2">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-800 bg-slate-700/35 py-2 text-xs font-bold tracking-wider text-slate-200 transition hover:bg-slate-700/50 active:scale-[0.98]"
              >
                BACK TO REPORT
              </button>
            )}
            {onNewGame && (
              <button
                type="button"
                onClick={onNewGame}
                className="rounded-xl border border-rose-950 bg-rose-500/20 py-2 text-xs font-bold tracking-wider text-rose-200 transition hover:bg-rose-500/30 active:scale-[0.98]"
              >
                GIVE UP (NEW)
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="text-center text-[11px] text-slate-400">
            {recommendedUpgrade
              ? `Recommended: ${
                  recommendedUpgrade.kind === "ship"
                    ? "Ship Chassis"
                    : recommendedUpgrade.key
                }`
              : "Refit before launching next round"}
          </div>
          <button
            type="button"
            onClick={onNextRound}
            className="w-full rounded-xl border border-cyan-900/90 bg-cyan-500/25 py-2 text-sm font-bold tracking-wider text-cyan-200 transition hover:bg-cyan-500/35 active:scale-[0.98]"
          >
            LAUNCH ROUND {activeRound + 1}
          </button>
        </>
      )}

      <button
        type="button"
        disabled={!canPrestige}
        onClick={onPrestige}
        className={`w-full rounded-xl border py-2 text-sm font-bold tracking-wider transition ${
          canPrestige
            ? "border-purple-900/90 bg-purple-500/25 text-purple-200 hover:bg-purple-500/35 active:scale-[0.98]"
            : "border-slate-900 bg-slate-800/60 text-slate-400"
        }`}
      >
        {canPrestige
          ? `PRESTIGE RESET (+${formatCompact(pendingCores)} CORES)`
          : `PRESTIGE LOCKED (NEED 5 CORES • ${pendingCores}/5)`}
      </button>
    </div>
  );
}
