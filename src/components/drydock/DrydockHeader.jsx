import { formatCompact } from "../../utils/formatters";

export function DrydockHeader({
  isLossMode,
  activeRound,
  roundSummary,
  gems,
  coresBank,
  credits,
}) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div>
        <div
          className={`text-sm font-bold tracking-wider ${
            isLossMode ? "text-rose-400" : "text-cyan-400"
          }`}
        >
          {isLossMode ? "EMERGENCY REFIT" : "SECTOR DRYDOCK & REFIT"}
        </div>
        <h2 className="font-mono text-xl font-black tracking-wide text-white">
          {isLossMode
            ? `ROUND ${activeRound} FAILED`
            : `ROUND ${activeRound} CLEARED`}
        </h2>
      </div>
      <div className="text-right font-mono text-xs leading-snug tabular-nums">
        {!isLossMode && roundSummary && (
          <div className="font-bold text-fuchsia-400">
            ROUND +{formatCompact(roundSummary.gemsEarned)} GEMS
          </div>
        )}
        <div className="text-slate-200">
          BANK:{" "}
          <span className="font-semibold text-white">
            {formatCompact(gems)}
          </span>{" "}
          GEMS
        </div>
        <div className="text-slate-300">
          BANK:{" "}
          <span className="font-semibold text-white">
            {formatCompact(coresBank)}
          </span>{" "}
          CORES
        </div>
        <div className="text-emerald-300/90">
          BANK:{" "}
          <span className="font-semibold text-emerald-200">
            {formatCompact(credits)}
          </span>{" "}
          CR
        </div>
      </div>
    </div>
  );
}
